/**
 * Extra content for the "Hire <technology> developers" pages.
 * The intro, FAQ and related skills come from the API (admin-editable);
 * this file adds the deeper, technology-specific sections. Technologies
 * without an entry here get the shared sections built from the API copy.
 */

export interface HireRow { topic: string; detail: string; ask: string }
export interface HireItem { title: string; text: string }
export interface HireTool { name: string; holds: string; where: string; when: string }

export interface HireContent {
  /** Things a client usually names in the requirement (hero chips). */
  chips: string[];
  /** "What changed recently" table with one interview question per row. */
  changes: { title: string; intro: string; rows: HireRow[] };
  /** Kinds of work, shown as six cards. */
  work: { title: string; intro: string; items: HireItem[] };
  /** Library / tool choices table. */
  tools: { title: string; intro: string; cols: [string, string, string, string]; rows: HireTool[] };
  /** Six things to check on a profile. */
  checks: HireItem[];
  /** Skills often hired with this one. */
  alongside: HireItem[];
  /** Interview questions with what a good answer covers. */
  interview: HireItem[];
  /** Short "how to write the requirement" paragraph. */
  howTo: string;
  /** "X or Y" comparison. */
  versus: { title: string; text: string };
}

const C: Record<string, HireContent> = {
  react: {
    chips: ['React', 'TypeScript', 'Next.js', 'Redux / React Query', 'Tailwind CSS', 'Jest', 'Playwright', 'REST & GraphQL'],
    changes: {
      title: 'React 19 and the Next.js App Router: what changes for hiring',
      intro: 'React 19 changed how data loads and how forms submit, and the React Compiler removes most hand-written memoization. Each row ends with a question that shows whether the candidate has used the feature on a real project.',
      rows: [
        { topic: 'Server Components', detail: 'Components render on the server unless the file starts with "use client". They can query data directly and send no JavaScript to the browser.', ask: 'On a page with a filterable table, which parts stay on the server and where does the client boundary go?' },
        { topic: 'Actions and useActionState', detail: 'A form can submit straight to an async function. useActionState returns the result and a pending flag, and useOptimistic shows the change before the server confirms it.', ask: 'How do you validate input on the server and show each error next to the right field?' },
        { topic: 'React Compiler', detail: 'The compiler memoizes components for you, so much of the hand-written useMemo and useCallback code becomes unnecessary.', ask: 'Have you turned the compiler on in a real codebase? Which components did it skip, and why?' },
        { topic: 'Smaller API changes', detail: 'ref is an ordinary prop now, so new components do not need forwardRef. The use API reads a promise or a context during render.', ask: 'What did you change when you moved an app from React 18 to React 19?' },
        { topic: 'Caching in Next.js', detail: 'Caching is now opt-in: you mark what to cache and for how long, and the rest is fetched fresh on each request.', ask: 'How would you cache a product list for an hour and still read the cart fresh on every request?' },
        { topic: 'Create React App', detail: 'Create React App is deprecated. New single-page apps usually start on Vite, or on a framework such as Next.js.', ask: 'Have you moved a Create React App project to Vite? What had to change?' },
      ],
    },
    work: {
      title: 'Kinds of React work, and who fits each',
      intro: 'React work splits into a few clear kinds. Name yours in the requirement and companies send the right people.',
      items: [
        { title: 'Product dashboards', text: 'Tables, filters, charts and role-based screens for SaaS products. Needs strong state and data-fetching habits.' },
        { title: 'Marketing and content sites', text: 'Next.js pages that load fast and rank well. Needs a feel for Core Web Vitals, images and caching.' },
        { title: 'E-commerce storefronts', text: 'Product lists, carts and checkout flows with payments. Needs care for forms, errors and edge cases.' },
        { title: 'Design systems', text: 'Shared component libraries in Storybook with tokens, accessibility and visual tests, used by many teams.' },
        { title: 'Editors and rich tools', text: 'Drag and drop, canvases and real-time collaboration. Needs deep knowledge of rendering and performance.' },
        { title: 'Legacy upgrades', text: 'Moving class components, old Redux and Create React App projects to current React and Vite.' },
      ],
    },
    tools: {
      title: 'State management: what to ask for',
      intro: 'Name the state library in your requirement so companies send profiles that list it. Each option solves a different problem, and plenty of apps run two of them side by side.',
      cols: ['Library', 'What it holds', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'TanStack Query (React Query)', holds: 'Data from your API, held as a cache with loading, error and stale states', where: 'Apps that read and write through REST or GraphQL', when: 'Your screens fetch a lot of API data and you want caching, retries and background refreshing handled in one place.' },
        { name: 'Redux Toolkit', holds: 'One central store for app state, with RTK Query for API data', where: 'Large apps with many screens sharing state', when: 'The product already uses Redux, or you need strict, traceable state changes.' },
        { name: 'Zustand', holds: 'Small stores with very little setup', where: 'Small and mid-size apps', when: 'You want simple shared state without Redux ceremony.' },
        { name: 'React Context', holds: 'Values passed down the tree, built into React', where: 'Theme, language and the signed-in user', when: 'Values change rarely. It is not a replacement for a data cache.' },
      ],
    },
    checks: [
      { title: 'Hooks and component design', text: 'Function components with hooks, state kept close to where it is used, and no useEffect where a plain calculation during render would do.' },
      { title: 'TypeScript', text: 'Typed props and API responses, generics in shared components, and very few any types.' },
      { title: 'Data fetching and state', text: 'Hands-on work with React Query, SWR or Redux Toolkit, and a clear idea of what belongs in server cache and what belongs in UI state.' },
      { title: 'Performance', text: 'Has found a slow render with the React DevTools profiler and fixed it with memoization, code splitting or a smaller bundle.' },
      { title: 'Testing', text: 'Unit tests with Jest or Vitest and React Testing Library. On larger projects, end-to-end tests with Playwright or Cypress.' },
      { title: 'Accessibility and CSS', text: 'Semantic HTML, keyboard support and focus handling, plus the styling approach your team already uses.' },
    ],
    alongside: [
      { title: 'TypeScript', text: 'Most React codebases now use it. Say so in your requirement if yours does.' },
      { title: 'Next.js', text: 'Server rendering and routing for marketing and SaaS front ends.' },
      { title: 'Node.js', text: 'A React developer who can also write the API saves a hand-off between two people.' },
      { title: 'React Native', text: 'The same component model on iOS and Android. Many React developers have shipped mobile apps too.' },
      { title: 'React Query and Redux', text: 'Name the one your app uses so the profiles match.' },
      { title: 'MERN stack', text: 'MongoDB, Express, React and Node in one person, for small teams that need one engineer across the whole product.' },
    ],
    interview: [
      { title: 'When would you avoid useEffect?', text: 'A good answer: when a value can be worked out from props or state during render, when the logic belongs in an event handler, and when a data library already handles the fetching.' },
      { title: 'A page feels slow. How do you find out why?', text: 'They measure before changing anything: the React DevTools profiler, the Performance panel, bundle size and network waterfalls. Then they fix the biggest cause first.' },
      { title: 'Where does this state live?', text: 'Give a filter, a form and the signed-in user. Listen for URL state, local state and context, and for server data kept in a query cache.' },
      { title: 'How do you test a form?', text: 'Testing Library queries by role and label, user events instead of internal calls, and a check of the error states, not only the success path.' },
      { title: 'Walk me through a hard bug you fixed', text: 'Real stories mention stale closures, race conditions between requests or hydration mismatches, and how they proved the fix.' },
    ],
    howTo: 'Write the requirement around your stack: "React 18, TypeScript, Next.js App Router and React Query" brings better matches than "frontend developer". Add the experience level, whether the work is remote, hybrid or on-site, and the date you need the person to start.',
    versus: { title: 'React or Angular for your project', text: 'React handles the view layer and leaves routing, forms and data fetching to other packages, so teams get a lot of freedom and need to choose well. Angular ships those pieces in one framework with a fixed structure, which large teams with many developers often prefer. If your codebase already exists, hire for what it uses.' },
  },

  angular: {
    chips: ['Angular', 'TypeScript', 'RxJS', 'NgRx / Signals', 'Angular Material', 'Jasmine / Jest', 'Cypress', 'REST APIs'],
    changes: {
      title: 'Modern Angular: what changes for hiring',
      intro: 'Angular has changed a lot in the last few major versions. Someone who last worked on Angular 12 writes very different code from someone on a current version. These questions show which one you are talking to.',
      rows: [
        { topic: 'Standalone components', detail: 'Components no longer need NgModules. New projects are standalone by default, with imports listed on each component.', ask: 'Have you moved an NgModule app to standalone components? How did you do it step by step?' },
        { topic: 'Signals', detail: 'signal, computed and effect give fine-grained reactivity without subscriptions for local and shared state.', ask: 'When do you still reach for RxJS instead of signals?' },
        { topic: 'New control flow', detail: '@if, @for and @switch replace *ngIf and *ngFor in templates, and @for needs a track expression.', ask: 'What does track do in @for, and what goes wrong if you pick the wrong key?' },
        { topic: 'Deferrable views', detail: '@defer loads part of a template later, for example when it scrolls into view, without manual lazy loading.', ask: 'Which part of a dashboard would you defer, and how would you measure the gain?' },
        { topic: 'Zoneless change detection', detail: 'Apps can run without zone.js, relying on signals and explicit triggers to update the view.', ask: 'What breaks when you remove zone.js from an older app?' },
      ],
    },
    work: {
      title: 'Kinds of Angular work, and who fits each',
      intro: 'Most Angular projects fall into a few groups. Say which one is yours.',
      items: [
        { title: 'Enterprise portals', text: 'Many screens, roles and permissions, usually for banking, insurance or logistics.' },
        { title: 'Admin consoles', text: 'Data tables, filters, bulk actions and reports on top of REST or GraphQL back ends.' },
        { title: 'Complex forms', text: 'Multi-step reactive forms with custom validators, conditional fields and drafts.' },
        { title: 'AngularJS migrations', text: 'Moving old AngularJS 1.x apps to current Angular, often screen by screen.' },
        { title: 'Component libraries', text: 'Shared UI kits on Angular Material or the CDK, used across several apps.' },
        { title: 'Version upgrades', text: 'Bringing an app several major versions forward and cleaning up deprecated APIs.' },
      ],
    },
    tools: {
      title: 'State management: what to ask for',
      intro: 'Angular apps manage state in a few common ways. Name yours so the profiles match.',
      cols: ['Approach', 'What it holds', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'Signals and services', holds: 'Local and shared state in injectable services', where: 'New apps and most mid-size apps', when: 'You are starting fresh or already moving to signals.' },
        { name: 'NgRx Store', holds: 'One central store with actions, reducers and effects', where: 'Large apps with many teams', when: 'Your app already uses NgRx or needs strict, traceable state changes.' },
        { name: 'NgRx SignalStore', holds: 'Signal-based stores with less boilerplate', where: 'Teams moving from NgRx to signals', when: 'You want structure without the full action/reducer setup.' },
        { name: 'RxJS subjects', holds: 'Streams of values in services', where: 'Older apps and event-heavy screens', when: 'Your codebase is built around observables.' },
      ],
    },
    checks: [
      { title: 'RxJS', text: 'Comfort with switchMap, combineLatest and unsubscribing correctly. Most real Angular code depends on it.' },
      { title: 'Current Angular', text: 'Standalone components, signals and the new control flow in recent projects, not only older versions.' },
      { title: 'Forms', text: 'Reactive forms with custom and async validators, and dynamic form arrays.' },
      { title: 'Performance', text: 'OnPush change detection, lazy-loaded routes and trackBy or track in lists.' },
      { title: 'Testing', text: 'Unit tests with Jasmine or Jest and TestBed, and end-to-end tests with Cypress or Playwright.' },
      { title: 'TypeScript', text: 'Strict mode, typed HTTP responses and generics in shared services.' },
    ],
    alongside: [
      { title: 'TypeScript', text: 'Every Angular app uses it, so check the depth, not just the name.' },
      { title: 'Node.js', text: 'For developers who can also build the API behind the portal.' },
      { title: '.NET', text: 'Angular with ASP.NET Core is a very common enterprise pairing.' },
      { title: 'Java', text: 'Angular with Spring Boot back ends is common in banking and insurance.' },
      { title: 'React', text: 'Useful when the company runs both frameworks across products.' },
      { title: 'QA Automation', text: 'Cypress or Playwright testers who know Angular apps well.' },
    ],
    interview: [
      { title: 'How do you avoid memory leaks with subscriptions?', text: 'Look for the async pipe, takeUntilDestroyed, or signals, and an understanding of which observables complete on their own.' },
      { title: 'When would you use OnPush?', text: 'Most components. They should explain immutable inputs, markForCheck and how signals fit in.' },
      { title: 'How would you build a multi-step form?', text: 'One FormGroup per step or one large form, saving drafts, and validating across steps.' },
      { title: 'How do you lazy-load a feature?', text: 'Route-level loadComponent or loadChildren, and @defer for parts of a page.' },
      { title: 'Tell me about an upgrade you did', text: 'Real stories mention ng update, breaking changes, third-party libraries that lagged behind, and how they tested.' },
    ],
    howTo: 'Mention the Angular version you run, the state approach (signals, NgRx or RxJS services), the back end it talks to, and whether you need help with an upgrade. Add the experience level and the start date.',
    versus: { title: 'Angular or React for your project', text: 'Angular gives you routing, forms, HTTP and testing in one framework with a fixed structure, which helps large teams stay consistent. React is smaller and leaves those choices to you. For an existing product, hire for the framework it already uses.' },
  },

  nodejs: {
    chips: ['Node.js', 'TypeScript', 'Express / NestJS', 'PostgreSQL', 'MongoDB', 'Redis', 'Docker', 'AWS'],
    changes: {
      title: 'Current Node.js: what changes for hiring',
      intro: 'Recent Node.js versions added things that used to need extra packages. Developers who keep up use them; the questions below show who does.',
      rows: [
        { topic: 'Built-in fetch', detail: 'fetch is available globally, so many projects no longer need axios or node-fetch.', ask: 'How do you set timeouts and retries on fetch in Node?' },
        { topic: 'Built-in test runner', detail: 'node:test and node --test cover many unit testing needs without Jest.', ask: 'When would you still pick Jest or Vitest over node:test?' },
        { topic: 'Watch mode and env files', detail: 'node --watch and --env-file replace nodemon and dotenv in simple setups.', ask: 'What do you use for local development today, and why?' },
        { topic: 'Running TypeScript', detail: 'Recent versions can strip TypeScript types and run .ts files directly.', ask: 'How do you build and run TypeScript in production today?' },
        { topic: 'ES modules', detail: 'ES modules are the default for new code, with require of ES modules now supported.', ask: 'What problems have you hit mixing CommonJS and ES modules?' },
      ],
    },
    work: {
      title: 'Kinds of Node.js work, and who fits each',
      intro: 'Node.js shows up in many places. Say which one you need.',
      items: [
        { title: 'REST and GraphQL APIs', text: 'Express, Fastify or NestJS services with auth, validation and a database.' },
        { title: 'Real-time features', text: 'Chat, notifications and live dashboards with WebSockets or Socket.io.' },
        { title: 'Microservices', text: 'Small services talking over queues such as Kafka, RabbitMQ or SQS.' },
        { title: 'Integrations', text: 'Payment gateways, CRMs, webhooks and third-party APIs.' },
        { title: 'Serverless functions', text: 'AWS Lambda or similar, with careful cold start and cost handling.' },
        { title: 'Back ends for front ends', text: 'A thin API layer shaped for one web or mobile app.' },
      ],
    },
    tools: {
      title: 'Frameworks: what to ask for',
      intro: 'Name the framework so companies send people who have shipped with it.',
      cols: ['Framework', 'What it gives you', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'Express', holds: 'A minimal router and middleware', where: 'Most existing Node APIs', when: 'Your codebase already uses it, or you want a small API.' },
        { name: 'NestJS', holds: 'Modules, dependency injection and decorators', where: 'Large APIs and teams that like structure', when: 'You want an Angular-like structure on the back end.' },
        { name: 'Fastify', holds: 'A fast router with schema validation', where: 'High-throughput APIs', when: 'Performance matters and you want JSON schema validation built in.' },
        { name: 'Prisma or Drizzle', holds: 'Typed database access', where: 'TypeScript projects on SQL databases', when: 'You want typed queries and migrations.' },
      ],
    },
    checks: [
      { title: 'Async code', text: 'Clean async/await, error handling that never swallows failures, and no blocking work on the event loop.' },
      { title: 'Databases', text: 'Real work with PostgreSQL, MySQL or MongoDB, including indexes and migrations.' },
      { title: 'API design', text: 'Validation, pagination, versioning and consistent errors.' },
      { title: 'Security', text: 'Auth with JWT or sessions, input validation, rate limits and secrets kept out of code.' },
      { title: 'Testing', text: 'Unit and integration tests against a real database or containers.' },
      { title: 'Deployment', text: 'Docker, logs, health checks and at least one cloud.' },
    ],
    alongside: [
      { title: 'TypeScript', text: 'Most new Node services are written in it.' },
      { title: 'React', text: 'For full stack work across the API and the web app.' },
      { title: 'PostgreSQL', text: 'The most common database behind Node APIs.' },
      { title: 'AWS', text: 'Lambda, ECS and RDS are frequent homes for Node services.' },
      { title: 'Docker', text: 'For services that need to run the same everywhere.' },
      { title: 'Next.js', text: 'When the same developer owns the server-rendered front end.' },
    ],
    interview: [
      { title: 'What blocks the event loop?', text: 'CPU-heavy work, sync file or crypto calls and huge JSON parsing. Good answers mention worker threads or queues.' },
      { title: 'How do you handle errors in an Express app?', text: 'Central error middleware, typed errors, no leaked stack traces, and logging with context.' },
      { title: 'How would you add rate limiting?', text: 'Per user or IP, with a shared store such as Redis when there is more than one instance.' },
      { title: 'How do you run a long job?', text: 'A queue with workers, retries and visibility of failures, not a request that waits.' },
      { title: 'Tell me about a production incident', text: 'What broke, how they found it from logs or metrics, and what they changed afterwards.' },
    ],
    howTo: 'Name the framework (Express, NestJS or Fastify), the database, the cloud and whether the person also needs front-end skills. Add experience, work mode and start date.',
    versus: { title: 'Node.js or Java for your back end', text: 'Node.js is quick to build with and shares a language with the front end, which suits APIs and real-time features. Java with Spring Boot is common for large, long-lived systems with heavy business rules. Pick the one your team can maintain.' },
  },

  java: {
    chips: ['Java 17 / 21', 'Spring Boot', 'Microservices', 'Hibernate / JPA', 'Kafka', 'PostgreSQL', 'Docker', 'AWS'],
    changes: {
      title: 'Modern Java: what changes for hiring',
      intro: 'Plenty of production code still runs on Java 8, but most new work is on Java 17 or 21 with Spring Boot 3. These questions tell you which world a candidate has worked in.',
      rows: [
        { topic: 'Virtual threads', detail: 'Java 21 virtual threads let blocking code scale to many concurrent requests without reactive frameworks.', ask: 'Where would virtual threads help in your last service, and where would they not?' },
        { topic: 'Records and sealed types', detail: 'Records replace boilerplate data classes; sealed interfaces limit which classes can implement them.', ask: 'Where have you used records instead of Lombok?' },
        { topic: 'Pattern matching', detail: 'switch and instanceof can match on types and destructure records.', ask: 'Show how you would replace a chain of instanceof checks.' },
        { topic: 'Spring Boot 3', detail: 'Moved to Jakarta EE packages and Java 17 as the minimum, with better observability built in.', ask: 'What did you change when upgrading from Spring Boot 2 to 3?' },
        { topic: 'Native images', detail: 'GraalVM native images start fast and use less memory, with some limits on reflection.', ask: 'Have you built a native image? What broke?' },
      ],
    },
    work: {
      title: 'Kinds of Java work, and who fits each',
      intro: 'Java covers a wide range. Say which one is yours.',
      items: [
        { title: 'Spring Boot microservices', text: 'REST services with Spring Data, security and service-to-service calls.' },
        { title: 'Banking and payments', text: 'Transactions, audit trails and strict correctness rules.' },
        { title: 'Event-driven systems', text: 'Kafka or RabbitMQ consumers and producers with retries and ordering.' },
        { title: 'Monolith to services', text: 'Breaking a large app into services step by step.' },
        { title: 'Batch processing', text: 'Spring Batch jobs for reports, imports and reconciliation.' },
        { title: 'Upgrades', text: 'Moving Java 8 code to 17 or 21 and Spring Boot 2 to 3.' },
      ],
    },
    tools: {
      title: 'Frameworks and tools: what to ask for',
      intro: 'Name the pieces of your stack so the profiles match.',
      cols: ['Tool', 'What it does', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'Spring Boot', holds: 'App setup, web, data and security', where: 'Almost every new Java service', when: 'Always, along with the version you run.' },
        { name: 'Hibernate / JPA', holds: 'Object-relational mapping', where: 'Apps with relational databases', when: 'Your data layer uses entities and repositories.' },
        { name: 'Kafka', holds: 'Event streaming between services', where: 'Event-driven and high-volume systems', when: 'Services talk through events.' },
        { name: 'Quarkus or Micronaut', holds: 'Lighter frameworks with fast start-up', where: 'Cloud-native and serverless Java', when: 'Your team already chose one of them.' },
      ],
    },
    checks: [
      { title: 'Core Java', text: 'Collections, streams, generics and concurrency used correctly.' },
      { title: 'Spring Boot', text: 'Configuration, profiles, security and testing with Spring.' },
      { title: 'Databases', text: 'JPA with an understanding of lazy loading, N+1 queries and transactions.' },
      { title: 'Messaging', text: 'Kafka or RabbitMQ with retries, idempotency and dead letter handling.' },
      { title: 'Testing', text: 'JUnit 5, Mockito and integration tests with Testcontainers.' },
      { title: 'Operations', text: 'Docker, metrics, logging and reading a thread dump.' },
    ],
    alongside: [
      { title: 'Angular', text: 'A common front end for Spring Boot back ends.' },
      { title: 'React', text: 'For full stack Java developers.' },
      { title: 'AWS', text: 'EKS, RDS and SQS are frequent homes for Java services.' },
      { title: 'Kubernetes', text: 'Most Java microservices run on it.' },
      { title: 'Kafka', text: 'For event-driven systems.' },
      { title: 'QA Automation', text: 'Selenium and REST Assured testers who know Java.' },
    ],
    interview: [
      { title: 'How do you find an N+1 query?', text: 'SQL logging or metrics, then fetch joins, entity graphs or batch fetching.' },
      { title: 'Explain a transaction boundary in Spring', text: '@Transactional on the service layer, propagation, and why self-calls skip the proxy.' },
      { title: 'How do you make a Kafka consumer safe to retry?', text: 'Idempotent handling, keys, and a dead letter topic for messages that keep failing.' },
      { title: 'A service uses too much memory. What next?', text: 'Heap dump, GC logs, profiler, then fix the cause rather than raise the limit.' },
      { title: 'Tell me about an upgrade you did', text: 'Java or Spring Boot version jumps, Jakarta namespace changes and library conflicts.' },
    ],
    howTo: 'Mention the Java and Spring Boot versions, messaging, database and cloud. Say if the work is new services or maintenance of a large codebase. Add experience, work mode and start date.',
    versus: { title: 'Java or .NET for enterprise work', text: 'Both are mature, fast and well supported. Java with Spring Boot is the usual choice in banking and large Linux-based estates; .NET fits companies already on Microsoft tools and Azure. Hire for the platform your systems already run on.' },
  },

  python: {
    chips: ['Python 3', 'Django', 'FastAPI', 'Flask', 'PostgreSQL', 'Celery', 'pandas', 'AWS'],
    changes: {
      title: 'Current Python: what changes for hiring',
      intro: 'Python code written today looks different from code written five years ago. These questions show who keeps up.',
      rows: [
        { topic: 'Type hints', detail: 'Typed functions checked with mypy or pyright are normal in serious codebases.', ask: 'How strict is type checking in your last project, and what did it catch?' },
        { topic: 'FastAPI and Pydantic', detail: 'Typed request and response models generate validation and API docs automatically.', ask: 'How do you share Pydantic models between the API and background jobs?' },
        { topic: 'Async', detail: 'asyncio and async frameworks handle many concurrent I/O calls in one process.', ask: 'When does async make a Python service slower instead of faster?' },
        { topic: 'Packaging', detail: 'pyproject.toml is standard, and newer tools such as uv and Poetry manage environments.', ask: 'How do you pin dependencies and build a reproducible image?' },
        { topic: 'Faster interpreter', detail: 'Recent versions are noticeably faster, and an experimental build without the GIL exists.', ask: 'What did you gain or lose moving to a newer Python version?' },
      ],
    },
    work: {
      title: 'Kinds of Python work, and who fits each',
      intro: 'Python covers web, data and automation. Say which one you need.',
      items: [
        { title: 'Django web apps', text: 'Admin-heavy products, portals and content sites.' },
        { title: 'FastAPI services', text: 'Typed, fast APIs for web and mobile apps.' },
        { title: 'Data pipelines', text: 'ETL jobs with pandas, Airflow or Spark.' },
        { title: 'Automation', text: 'Scripts and bots for reports, scraping and back-office tasks.' },
        { title: 'Machine learning', text: 'Training and serving models with scikit-learn or PyTorch.' },
        { title: 'Background jobs', text: 'Celery or RQ workers for emails, exports and scheduled tasks.' },
      ],
    },
    tools: {
      title: 'Frameworks: what to ask for',
      intro: 'Name the framework you run so companies send people who know it.',
      cols: ['Framework', 'What it gives you', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'Django', holds: 'ORM, admin, auth and templates in one', where: 'Full web products and portals', when: 'You want a lot built in or already run Django.' },
        { name: 'FastAPI', holds: 'Typed APIs with automatic docs', where: 'APIs for web and mobile apps', when: 'You need a fast, typed API.' },
        { name: 'Flask', holds: 'A small core you extend', where: 'Small services and older apps', when: 'Your codebase already uses it.' },
        { name: 'Celery', holds: 'Background task queue', where: 'Apps with emails, exports or schedules', when: 'Work must run outside the request.' },
      ],
    },
    checks: [
      { title: 'Clean Python', text: 'Readable functions, type hints and sensible use of the standard library.' },
      { title: 'Web framework depth', text: 'Real projects in Django, FastAPI or Flask, not only tutorials.' },
      { title: 'Databases', text: 'SQL and an ORM, with migrations and query tuning.' },
      { title: 'Testing', text: 'pytest with fixtures, and tests against a real database.' },
      { title: 'Background work', text: 'Celery or similar with retries and monitoring.' },
      { title: 'Deployment', text: 'Docker, gunicorn or uvicorn, and one cloud.' },
    ],
    alongside: [
      { title: 'Data Engineering', text: 'For pipelines and warehouses.' },
      { title: 'Machine Learning', text: 'For model training and serving.' },
      { title: 'React', text: 'For full stack Python developers.' },
      { title: 'AWS', text: 'Lambda, ECS and RDS are common homes for Python apps.' },
      { title: 'Docker', text: 'For reproducible builds and deploys.' },
      { title: 'PostgreSQL', text: 'The usual database behind Django and FastAPI.' },
    ],
    interview: [
      { title: 'How do you find a slow Django view?', text: 'Debug toolbar or query logging, select_related and prefetch_related, and indexes.' },
      { title: 'When would you use async in Python?', text: 'Many concurrent I/O calls. Not for CPU-heavy work, which needs processes or a queue.' },
      { title: 'How do you structure settings and secrets?', text: 'Environment variables, separate settings per environment and nothing secret in the repo.' },
      { title: 'How do you test code that calls an external API?', text: 'Mock at the boundary, record responses, and keep one real integration test.' },
      { title: 'Tell me about a script that saved time', text: 'Good stories include who used it, how it failed safely and how it was scheduled.' },
    ],
    howTo: 'Say whether you need web (Django or FastAPI), data or automation work, plus the database and cloud. Add experience, work mode and start date.',
    versus: { title: 'Python or Node.js for your API', text: 'Python is strong when the API sits next to data work or machine learning. Node.js shares a language with the front end and is good at real-time features. Both build solid APIs, so let the rest of your stack decide.' },
  },

  flutter: {
    chips: ['Flutter', 'Dart 3', 'Riverpod / Bloc', 'Firebase', 'REST APIs', 'Play Store', 'App Store', 'CI/CD'],
    changes: {
      title: 'Current Flutter: what changes for hiring',
      intro: 'Flutter and Dart moved quickly in the last few releases. These questions show whether a developer works on a current setup.',
      rows: [
        { topic: 'Dart 3', detail: 'Sound null safety, records, patterns and sealed classes are standard.', ask: 'Where have you used sealed classes and pattern matching for app state?' },
        { topic: 'Impeller renderer', detail: 'Impeller is the default renderer on iOS and Android and removes most shader jank.', ask: 'Have you hit any rendering differences after the switch?' },
        { topic: 'State management', detail: 'Riverpod and Bloc are the most common choices in production apps.', ask: 'Why did your last app use Riverpod or Bloc, and what would you change?' },
        { topic: 'Material 3', detail: 'Material 3 is the default design system, with new components and theming.', ask: 'How do you keep an app on-brand with Material 3 theming?' },
        { topic: 'Web and desktop', detail: 'Flutter also targets web and desktop, with trade-offs in size and SEO.', ask: 'Would you use Flutter for a public website? Why or why not?' },
      ],
    },
    work: {
      title: 'Kinds of Flutter work, and who fits each',
      intro: 'Say which kind of app you are building.',
      items: [
        { title: 'Consumer apps', text: 'Polished screens, animations and smooth scrolling.' },
        { title: 'E-commerce and payments', text: 'Carts, checkouts and payment SDKs on both platforms.' },
        { title: 'Business apps', text: 'Forms, offline data and sync for field teams.' },
        { title: 'Native integrations', text: 'Platform channels for Bluetooth, camera, maps or custom SDKs.' },
        { title: 'Store releases', text: 'Signing, flavours, review rules and CI builds.' },
        { title: 'Rewrites', text: 'Moving two native apps to one Flutter codebase.' },
      ],
    },
    tools: {
      title: 'State management: what to ask for',
      intro: 'Name the approach your app uses so the profiles match.',
      cols: ['Library', 'What it holds', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'Riverpod', holds: 'Providers for state and async data', where: 'Most new apps', when: 'You want testable state without context boilerplate.' },
        { name: 'Bloc', holds: 'Events and states in streams', where: 'Large apps with strict patterns', when: 'Your team likes explicit events and states.' },
        { name: 'Provider', holds: 'Simple inherited state', where: 'Older and smaller apps', when: 'Your codebase already uses it.' },
        { name: 'GetX', holds: 'State, routing and DI in one', where: 'Some existing apps', when: 'You are maintaining an app built on it.' },
      ],
    },
    checks: [
      { title: 'Published apps', text: 'Apps live on the Play Store and App Store, not only demos.' },
      { title: 'State management', text: 'Riverpod or Bloc in a real project, with tests.' },
      { title: 'Performance', text: 'Smooth lists, const widgets and DevTools profiling.' },
      { title: 'Native bridges', text: 'Platform channels or plugins written when no package existed.' },
      { title: 'Offline and sync', text: 'Local storage and conflict handling for flaky networks.' },
      { title: 'Release process', text: 'Signing, flavours and CI builds for both stores.' },
    ],
    alongside: [
      { title: 'React Native', text: 'The other main cross-platform option.' },
      { title: 'Node.js', text: 'For the API behind the app.' },
      { title: 'Firebase', text: 'Auth, push notifications and analytics.' },
      { title: 'QA Automation', text: 'Mobile testers for both platforms.' },
      { title: 'AWS', text: 'For app back ends and file storage.' },
      { title: 'Python', text: 'For back ends that also do data work.' },
    ],
    interview: [
      { title: 'A list stutters while scrolling. What do you check?', text: 'Rebuild counts, const widgets, image sizes, and the DevTools performance view.' },
      { title: 'How do you handle state for a login flow?', text: 'A clear auth state, secure token storage and redirects on expiry.' },
      { title: 'How do you call native code?', text: 'Platform channels or an existing plugin, with error handling on both sides.' },
      { title: 'How do you ship to both stores?', text: 'Signing, versioning, flavours and a CI pipeline that builds both.' },
      { title: 'Tell me about an app you shipped', text: 'Real stories mention store review issues, crash reports and fixes after launch.' },
    ],
    howTo: 'Say whether the app is new or existing, which state library it uses, the back end and any native SDKs. Add experience, work mode and start date.',
    versus: { title: 'Flutter or React Native for your app', text: 'Flutter draws its own UI and gives very consistent results on both platforms. React Native uses native components and lets web React developers move across easily. Both ship real apps; pick the one your team can maintain.' },
  },

  php: {
    chips: ['PHP 8', 'Laravel', 'MySQL', 'REST APIs', 'Vue / React', 'Composer', 'Redis', 'Docker'],
    changes: {
      title: 'Modern PHP: what changes for hiring',
      intro: 'PHP 8 and current Laravel are very different from the PHP many people remember. These questions show who works on a modern setup.',
      rows: [
        { topic: 'PHP 8 features', detail: 'Named arguments, match, nullsafe operator, enums and readonly properties.', ask: 'Where did you use enums or readonly properties in your last project?' },
        { topic: 'Strict types', detail: 'Typed properties and return types, checked by PHPStan or Psalm.', ask: 'What level of static analysis does your team run?' },
        { topic: 'Current Laravel', detail: 'A slimmer app skeleton, typed casts and first-party tools such as Sanctum and Horizon.', ask: 'What changed in your app when you moved to a recent Laravel version?' },
        { topic: 'Queues and jobs', detail: 'Laravel queues with Redis and Horizon handle emails, exports and webhooks.', ask: 'How do you retry a failed job safely?' },
        { topic: 'Older codebases', detail: 'Many apps still run PHP 7 or CodeIgniter and need upgrades.', ask: 'How would you upgrade a PHP 7 app without breaking it?' },
      ],
    },
    work: {
      title: 'Kinds of PHP work, and who fits each',
      intro: 'Say which one you need.',
      items: [
        { title: 'Laravel products', text: 'SaaS apps, portals and admin panels.' },
        { title: 'E-commerce', text: 'WooCommerce, Magento or custom stores with payments.' },
        { title: 'APIs for mobile apps', text: 'Laravel APIs with Sanctum or Passport auth.' },
        { title: 'WordPress', text: 'Custom themes, plugins and performance fixes.' },
        { title: 'Upgrades', text: 'Moving PHP 7 and old frameworks to PHP 8 and Laravel.' },
        { title: 'Integrations', text: 'Payment gateways, SMS, email and CRMs.' },
      ],
    },
    tools: {
      title: 'Frameworks: what to ask for',
      intro: 'Name the framework so the profiles match.',
      cols: ['Framework', 'What it gives you', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'Laravel', holds: 'ORM, queues, auth and much more', where: 'Most new PHP products', when: 'You run Laravel or are starting fresh.' },
        { name: 'Symfony', holds: 'Reusable components and structure', where: 'Large, long-lived apps', when: 'Your codebase already uses it.' },
        { name: 'CodeIgniter', holds: 'A small, simple framework', where: 'Older apps', when: 'You are maintaining or upgrading one.' },
        { name: 'WordPress', holds: 'CMS with themes and plugins', where: 'Content sites and stores', when: 'Your site runs on it.' },
      ],
    },
    checks: [
      { title: 'Modern PHP', text: 'PHP 8 features, strict types and Composer.' },
      { title: 'Laravel depth', text: 'Eloquent, queues, events and policies in real projects.' },
      { title: 'Databases', text: 'MySQL indexes, migrations and avoiding N+1 queries.' },
      { title: 'Security', text: 'Validation, CSRF, SQL injection and safe file uploads.' },
      { title: 'Testing', text: 'PHPUnit or Pest with feature tests.' },
      { title: 'Deployment', text: 'Forge, Docker or a CI pipeline, not FTP.' },
    ],
    alongside: [
      { title: 'Vue.js', text: 'A common front end for Laravel apps.' },
      { title: 'React', text: 'For SPAs on top of Laravel APIs.' },
      { title: 'MySQL', text: 'The usual database for PHP apps.' },
      { title: 'AWS', text: 'For hosting and file storage.' },
      { title: 'Docker', text: 'For consistent environments.' },
      { title: 'QA Automation', text: 'Testers for web apps and APIs.' },
    ],
    interview: [
      { title: 'How do you spot an N+1 query in Laravel?', text: 'Debugbar or query logs, then eager loading with with().' },
      { title: 'How do you keep a controller thin?', text: 'Form requests, services or actions, and policies for permissions.' },
      { title: 'How do you handle a slow report?', text: 'A queued job, chunked queries and an email or download link when done.' },
      { title: 'How do you secure file uploads?', text: 'Validate type and size, store outside the web root, and serve through signed URLs.' },
      { title: 'Tell me about an upgrade', text: 'PHP or Laravel version jumps, deprecated helpers and package conflicts.' },
    ],
    howTo: 'Name the framework and version, the database, and whether you also need front-end or WordPress skills. Add experience, work mode and start date.',
    versus: { title: 'Laravel or Node.js for your product', text: 'Laravel gives you a lot out of the box and is quick for admin-heavy products. Node.js suits real-time features and teams that write JavaScript everywhere. Both work well; match your existing team.' },
  },

  net: {
    chips: ['C#', '.NET 8', 'ASP.NET Core', 'Entity Framework', 'SQL Server', 'Azure', 'Angular / React', 'Microservices'],
    changes: {
      title: 'Modern .NET: what changes for hiring',
      intro: 'Many companies still run .NET Framework 4.x, while new work is on current .NET. These questions show which one a candidate knows.',
      rows: [
        { topic: '.NET Framework to .NET', detail: 'Current .NET is cross-platform and much faster; moving old apps takes planning.', ask: 'How would you move a .NET Framework 4.8 app to current .NET?' },
        { topic: 'Minimal APIs', detail: 'Small APIs can be built without controllers, with endpoint filters and typed results.', ask: 'When do you pick minimal APIs over controllers?' },
        { topic: 'Blazor', detail: 'Blazor renders on the server or in the browser, and can mix both on one page.', ask: 'Would you use Blazor for a public site or an internal tool? Why?' },
        { topic: 'Native AOT', detail: 'Apps can compile ahead of time for fast start-up and small memory use.', ask: 'What limits did you hit with Native AOT?' },
        { topic: 'Observability', detail: 'Built-in OpenTelemetry support for logs, traces and metrics.', ask: 'How do you trace a slow request across services?' },
      ],
    },
    work: {
      title: 'Kinds of .NET work, and who fits each',
      intro: 'Say which one you need.',
      items: [
        { title: 'ASP.NET Core APIs', text: 'REST services with auth, EF Core and SQL Server.' },
        { title: 'Enterprise portals', text: 'Line-of-business apps with Angular or React front ends.' },
        { title: 'Azure cloud apps', text: 'App Service, Functions and Service Bus.' },
        { title: 'Legacy upgrades', text: '.NET Framework and Web Forms apps moved to current .NET.' },
        { title: 'Desktop apps', text: 'WPF or WinForms tools still used inside companies.' },
        { title: 'Integrations', text: 'ERP, payment and identity integrations.' },
      ],
    },
    tools: {
      title: 'Tools: what to ask for',
      intro: 'Name your stack so the profiles match.',
      cols: ['Tool', 'What it does', 'Where it fits', 'Put it in your requirement when'],
      rows: [
        { name: 'Entity Framework Core', holds: 'Object-relational mapping and migrations', where: 'Most data access', when: 'Your app uses it, which is most of them.' },
        { name: 'Dapper', holds: 'Fast, simple SQL mapping', where: 'Performance-critical queries', when: 'You write a lot of hand-tuned SQL.' },
        { name: 'MediatR / CQRS', holds: 'Commands and queries as separate handlers', where: 'Larger codebases', when: 'Your architecture is built around it.' },
        { name: 'Azure Service Bus', holds: 'Queues and topics', where: 'Distributed systems on Azure', when: 'Services talk through messages.' },
      ],
    },
    checks: [
      { title: 'C# depth', text: 'async/await, LINQ, generics and dependency injection used well.' },
      { title: 'ASP.NET Core', text: 'Middleware, auth and configuration in real APIs.' },
      { title: 'Data access', text: 'EF Core with an eye on generated SQL and migrations.' },
      { title: 'Cloud', text: 'Azure App Service, Functions or AKS in production.' },
      { title: 'Testing', text: 'xUnit or NUnit with integration tests.' },
      { title: 'Upgrades', text: 'Experience moving .NET Framework code forward, if you need it.' },
    ],
    alongside: [
      { title: 'Angular', text: 'A very common front end for .NET apps.' },
      { title: 'React', text: 'For full stack .NET developers.' },
      { title: 'Azure', text: 'The usual cloud for .NET workloads.' },
      { title: 'SQL Server', text: 'The usual database behind .NET apps.' },
      { title: 'DevOps', text: 'Azure DevOps pipelines and releases.' },
      { title: 'QA Automation', text: 'Testers who know .NET apps.' },
    ],
    interview: [
      { title: 'What does async do in ASP.NET Core?', text: 'Frees threads while waiting on I/O. Good answers mention avoiding .Result and .Wait().' },
      { title: 'How do you keep EF Core fast?', text: 'AsNoTracking for reads, projections, indexes and checking the SQL.' },
      { title: 'How do you secure an API?', text: 'JWT or cookie auth, policies, and secrets in Key Vault or similar.' },
      { title: 'How would you move a .NET Framework app?', text: 'Upgrade assistant, shared libraries first, then web, with tests at each step.' },
      { title: 'Tell me about a production issue', text: 'How they found it from logs or traces, and what they changed after.' },
    ],
    howTo: 'Mention the .NET version, front end, database and cloud, and whether you need upgrade experience. Add experience, work mode and start date.',
    versus: { title: '.NET or Java for enterprise work', text: 'Both are fast and mature. .NET fits companies on Microsoft tools and Azure; Java with Spring Boot is common in banking and Linux-based estates. Hire for the platform your systems run on.' },
  },
};

export function hireContent(slug: string): HireContent | null {
  return C[slug] ?? null;
}

/** Picks a stock photo for a technology so pages do not all look the same. */
const PHOTOS = ['two-developers', 'programmer-screens', 'code-review', 'design-team', 'team-lounge'];
export function heroPhoto(slug: string) {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PHOTOS[h % PHOTOS.length];
}
