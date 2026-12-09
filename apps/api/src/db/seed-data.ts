/** Skill dictionary with synonyms, popular flags and landing-page copy. Editable in Admin > Skills. */

export interface SkillSeed {
  name: string;
  synonyms: string[];
  popular?: boolean;
  landing?: { tagline: string; intro: string[]; useCases: string[]; lookFor: string[]; related: string[] };
}

export const SKILLS: SkillSeed[] = [
  {
    name: 'Angular', synonyms: ['AngularJS', 'Angular 2+', 'Angular.js', 'ng'], popular: true,
    landing: {
      tagline: 'Front-end developers who build large, structured web applications with Angular.',
      intro: [
        'Angular is the framework teams reach for when a web application has many screens, strict business rules and a long life ahead of it. Its opinionated structure, TypeScript foundation and built-in tooling for forms, routing and dependency injection make it a common choice for enterprise portals, admin consoles and internal tools across banking, insurance, logistics and healthcare.',
        'The developers listed on this page are employed by IT companies and are currently between projects. Each one has been added by their employer with their education, work history and projects, so you can judge real experience rather than a keyword list.',
      ],
      useCases: ['Enterprise dashboards and admin portals with role-based screens', 'Customer self-service portals for banking, insurance and telecom', 'Internal tools that integrate with REST or GraphQL back ends', 'Migrating older AngularJS applications to current Angular versions'],
      lookFor: ['Comfort with RxJS and reactive patterns, which most real Angular code depends on', 'Experience with state management such as NgRx or signals-based stores', 'Reactive forms with custom validators, and lazy-loaded routing', 'Unit testing with Jasmine or Jest and component testing habits'],
      related: ['TypeScript', 'RxJS', 'Node.js', 'React'],
    },
  },
  {
    name: 'React', synonyms: ['React.js', 'ReactJS'], popular: true,
    landing: {
      tagline: 'Front-end developers who build fast, component-based interfaces with React.',
      intro: [
        'React is the most widely used library for building user interfaces on the web. It powers everything from marketing sites and SaaS dashboards to complex editors and e-commerce storefronts. Because React is a library rather than a full framework, a good React developer also brings judgement about routing, data fetching, state management and the surrounding tools such as Next.js, Vite and TypeScript.',
        'The developers below are on the bench at IT companies right now. Their profiles were entered by the company that employs them and include the projects they have shipped, so you can see whether they have worked on the kind of product you are building.',
      ],
      useCases: ['SaaS products and dashboards with rich, interactive screens', 'E-commerce storefronts and checkout flows', 'Server-rendered marketing sites and content platforms built with Next.js', 'Design-system and component-library work for product teams'],
      lookFor: ['Solid understanding of hooks, rendering behaviour and performance tuning', 'Experience with a data layer such as React Query, Redux Toolkit or Zustand', 'TypeScript in day-to-day work, not just as a listed skill', 'Familiarity with testing tools like React Testing Library and Playwright'],
      related: ['Next.js', 'TypeScript', 'Node.js', 'React Native'],
    },
  },
  {
    name: 'Node.js', synonyms: ['NodeJS', 'Node', 'Express', 'Express.js', 'NestJS', 'Nest.js'], popular: true,
    landing: {
      tagline: 'Back-end developers who build APIs, services and real-time systems on Node.js.',
      intro: [
        'Node.js lets teams use JavaScript or TypeScript on the server, which is why it sits behind so many APIs, real-time applications and integration layers. Node developers typically work with Express, NestJS or Fastify, connect to PostgreSQL, MongoDB or Redis, and deploy to containers or serverless platforms.',
        'Each developer on this page is employed by an IT company and is currently available. Their profile shows the back-end systems they have built, the databases they have worked with and how long they have been doing it.',
      ],
      useCases: ['REST and GraphQL APIs for web and mobile products', 'Real-time features such as chat, notifications and live dashboards with WebSockets', 'Integration services that connect CRMs, payment gateways and third-party APIs', 'Background workers, queues and scheduled jobs'],
      lookFor: ['Clear understanding of asynchronous code, event loop behaviour and error handling', 'Hands-on experience with at least one relational database and SQL', 'Authentication, authorisation and input validation done properly', 'Experience writing tests and working with CI pipelines'],
      related: ['TypeScript', 'PostgreSQL', 'MongoDB', 'AWS'],
    },
  },
  {
    name: 'Java', synonyms: ['Core Java', 'Java 8', 'Java 11', 'Java 17', 'J2EE'], popular: true,
    landing: {
      tagline: 'Back-end and enterprise developers who build reliable systems with Java and Spring.',
      intro: [
        'Java remains the backbone of enterprise software: banking cores, insurance platforms, telecom billing, large e-commerce back ends and most of the microservices that sit behind them. Java developers on the bench usually bring Spring Boot, Hibernate or JPA, a relational database and experience with Maven or Gradle builds, and many have worked on migrations from monoliths to services.',
        'The developers listed here are available now and were added by the IT companies that employ them. You can see their education, their past employers and the systems they have worked on before you start a conversation.',
      ],
      useCases: ['Microservices with Spring Boot, REST and messaging (Kafka, RabbitMQ)', 'Core banking, payments and insurance platforms with strict reliability needs', 'Large back ends for e-commerce, logistics and ERP products', 'Modernising legacy Java EE applications'],
      lookFor: ['Depth in Spring Boot, dependency injection and transaction handling', 'Solid SQL and experience with JPA or Hibernate performance issues', 'Understanding of concurrency, memory and JVM tuning for production systems', 'Unit and integration testing with JUnit and Mockito'],
      related: ['Spring Boot', 'PostgreSQL', 'AWS', 'Kotlin'],
    },
  },
  {
    name: 'Python', synonyms: ['Flask', 'FastAPI', 'Python 3'], popular: true,
    landing: {
      tagline: 'Developers who build web back ends, automation and data pipelines in Python.',
      intro: [
        'Python is used for far more than scripting. Teams run production web back ends on Django and FastAPI, build data pipelines and reporting with pandas and Airflow, automate operations, and prototype quickly. A Python developer on the bench may lean towards web development, data engineering or automation, and their profile shows which.',
        'Every developer here is employed by an IT company and currently free to join a new project. Profiles include the frameworks and libraries they have actually shipped with.',
      ],
      useCases: ['Web applications and APIs with Django, Flask or FastAPI', 'Data pipelines, ETL jobs and reporting automation', 'Scripting and automation for operations and QA', 'Integration work with third-party APIs and internal systems'],
      lookFor: ['Experience with at least one web framework in production, not only tutorials', 'Database skills: SQL, ORMs and migrations', 'Good habits around virtual environments, packaging and testing with pytest', 'Clarity about whether their background is web, data or automation'],
      related: ['Django', 'PostgreSQL', 'AWS', 'Node.js'],
    },
  },
  {
    name: 'Flutter', synonyms: ['Dart', 'Flutter mobile'], popular: true,
    landing: {
      tagline: 'Mobile developers who ship Android and iOS apps from one Flutter codebase.',
      intro: [
        'Flutter lets a single team build native-feeling apps for Android and iOS, and increasingly for web and desktop, from one Dart codebase. It is popular with startups and product teams that need to launch on both platforms without doubling the work. Flutter developers typically handle state management, API integration, push notifications, in-app payments and store releases.',
        'The developers on this page are on the bench at IT companies and ready to start. Their profiles list the apps they have built and the packages and patterns they are comfortable with.',
      ],
      useCases: ['Consumer apps that must launch on Android and iOS at the same time', 'Field and workforce apps with offline support and device features', 'E-commerce, delivery and booking apps with payments and maps', 'Rewriting older native or hybrid apps on a single codebase'],
      lookFor: ['Experience with a state management approach such as Bloc, Riverpod or Provider', 'Published apps on the Play Store and App Store, with release experience', 'API integration, local storage and background tasks', 'Attention to platform conventions and performance on low-end devices'],
      related: ['React Native', 'Android', 'iOS', 'Firebase'],
    },
  },
  {
    name: 'PHP', synonyms: ['CodeIgniter', 'Symfony', 'Core PHP'], popular: true,
    landing: {
      tagline: 'Web developers who build and maintain applications with PHP, Laravel and WordPress.',
      intro: [
        'PHP still runs a very large share of the web, from business websites and e-commerce stores to custom portals built on Laravel, CodeIgniter and Symfony. PHP developers on the bench often combine back-end work with MySQL, front-end templating and deployment on shared or cloud hosting, which makes them a practical choice for small and mid-sized products.',
        'Each developer listed here is employed by an IT company and currently available. Their profile shows which frameworks and CMS platforms they have worked with and the sites they have delivered.',
      ],
      useCases: ['Custom web applications and portals built on Laravel', 'E-commerce stores with WooCommerce, Magento or custom carts', 'WordPress sites with custom themes and plugins', 'Maintaining and modernising older PHP applications'],
      lookFor: ['Clean MVC habits and experience with Composer and modern PHP versions', 'MySQL schema design and query tuning', 'Security basics: input validation, prepared statements, session handling', 'Comfort with front-end work when the project needs it'],
      related: ['Laravel', 'MySQL', 'JavaScript', 'Vue.js'],
    },
  },
  {
    name: '.NET', synonyms: ['dotnet', 'ASP.NET', 'ASP.NET Core', '.NET Core'], popular: true,
    landing: {
      tagline: 'Developers who build enterprise web applications and services with C# and .NET.',
      intro: [
        '.NET is a mainstay in enterprise and product companies that run on Microsoft technology. Developers work in C# with ASP.NET Core for web APIs and MVC applications, Entity Framework for data access and SQL Server as the usual database, often deployed on Azure. Many bench .NET developers also have experience with Blazor, WPF or Windows services.',
        'The developers below are available now and were listed by the IT companies that employ them. You can review their project history and the parts of the .NET platform they have used.',
      ],
      useCases: ['Web APIs and MVC applications on ASP.NET Core', 'Enterprise systems with SQL Server and Entity Framework', 'Cloud services and Azure-based deployments', 'Desktop and internal tools with WPF or Blazor'],
      lookFor: ['Strong C# fundamentals and understanding of async programming', 'Entity Framework and SQL Server experience, including performance work', 'Familiarity with dependency injection, middleware and clean architecture', 'Testing with xUnit or NUnit and working in CI pipelines'],
      related: ['C#', 'SQL Server', 'Azure', 'Angular'],
    },
  },
  {
    name: 'Vue.js', synonyms: ['Vue', 'VueJS', 'Nuxt', 'Nuxt.js'],
    landing: {
      tagline: 'Front-end developers who build approachable, well-structured interfaces with Vue.',
      intro: [
        'Vue is known for its gentle learning curve and clear conventions, which makes it a favourite for teams that want productive front-end work without heavy ceremony. Vue developers build single-page applications, admin panels and content sites with Nuxt, and often pair Vue with Laravel or Node back ends.',
        'The developers here are employed by IT companies and are between projects. Their profiles show the Vue versions, tooling and back ends they have worked with.',
      ],
      useCases: ['Admin panels and internal tools', 'Content and marketing sites with Nuxt and server-side rendering', 'Front ends for Laravel or Node applications', 'Progressive enhancement of existing server-rendered sites'],
      lookFor: ['Experience with Vue 3 and the Composition API', 'State management with Pinia or Vuex', 'Component design and reuse across a product', 'Testing with Vitest or Cypress'],
      related: ['JavaScript', 'TypeScript', 'Laravel', 'Node.js'],
    },
  },
  {
    name: 'React Native', synonyms: ['RN', 'Expo'],
    landing: {
      tagline: 'Mobile developers who build Android and iOS apps with React Native.',
      intro: [
        'React Native lets teams that already know React ship mobile apps for both platforms from one codebase. It is widely used for consumer apps, marketplace and delivery products and internal field apps. React Native developers deal with navigation, native modules, push notifications, app store releases and performance on real devices.',
        'The developers listed here are available now and were added by the IT companies that employ them, with the apps they have shipped and the native integrations they have handled.',
      ],
      useCases: ['Consumer and marketplace apps on both platforms', 'Apps that share code and components with an existing React web product', 'Field apps with camera, location and offline needs', 'Extending an existing native app with new React Native screens'],
      lookFor: ['Experience with Expo and bare workflows, and when to use each', 'Navigation, state management and API integration in production apps', 'Comfort with native build issues on Android and iOS', 'Published apps and release experience'],
      related: ['React', 'TypeScript', 'Flutter', 'Firebase'],
    },
  },
  {
    name: 'AWS', synonyms: ['Amazon Web Services', 'Cloud engineer', 'Cloud'],
    landing: {
      tagline: 'Cloud and DevOps engineers who build, deploy and run systems on AWS.',
      intro: [
        'Most products today run on the cloud, and AWS is the platform most teams choose. Cloud and DevOps engineers on the bench set up infrastructure with Terraform or CloudFormation, run containers on ECS or Kubernetes, build CI/CD pipelines, and look after monitoring, cost and security. Many also have experience with Azure or Google Cloud.',
        'The engineers listed here are employed by IT companies and currently free. Their profiles describe the environments they have set up and the services they have run in production.',
      ],
      useCases: ['Setting up or tidying up cloud infrastructure for a product', 'CI/CD pipelines with GitHub Actions, GitLab CI or Jenkins', 'Containerising applications and running them on ECS, EKS or Kubernetes', 'Monitoring, alerting, backups and cost control'],
      lookFor: ['Infrastructure as code with Terraform or similar', 'Hands-on experience with IAM, networking and security groups', 'Container and orchestration experience in production, not just labs', 'Clear habits around monitoring, logs and incident response'],
      related: ['Docker', 'Kubernetes', 'Linux', 'Node.js'],
    },
  },
  {
    name: 'QA Automation', synonyms: ['Automation testing', 'Cypress', 'SDET', 'Test automation', 'QA engineer'],
    landing: {
      tagline: 'QA engineers who build automated test suites and keep releases safe.',
      intro: [
        'Good test automation turns a nervous release into a routine one. QA automation engineers write and maintain end-to-end suites with Selenium, Cypress or Playwright, API tests with Postman or REST-assured, and performance checks with JMeter or k6, and they integrate all of it into the CI pipeline so problems show up before customers see them.',
        'The engineers on this page are on the bench at IT companies and available now. Their profiles show the tools they have used and the products they have tested.',
      ],
      useCases: ['Building an end-to-end regression suite for a web or mobile product', 'API test coverage for services and integrations', 'Performance and load testing before a launch', 'Setting up test reporting and quality gates in CI'],
      lookFor: ['Programming ability in JavaScript, Java or Python, not only record-and-play tools', 'Experience keeping large suites stable and fast', 'Understanding of test strategy: what to automate and what to leave manual', 'Comfort working alongside developers in the same repository'],
      related: ['Selenium', 'Playwright', 'Java', 'JavaScript'],
    },
  },
  { name: 'JavaScript', synonyms: ['JS', 'ES6', 'ECMAScript'] },
  { name: 'HTML', synonyms: ['HTML5'] },
  { name: 'CSS', synonyms: ['CSS3', 'SCSS', 'Sass', 'Tailwind', 'Tailwind CSS', 'Bootstrap'] },
  { name: 'RxJS', synonyms: [] },
  { name: 'NgRx', synonyms: [] },
  { name: 'Redux', synonyms: ['Redux Toolkit'] },
  { name: 'Spring Boot', synonyms: ['Springboot', 'Spring', 'Hibernate'] },
  { name: 'CI/CD', synonyms: ['Jenkins', 'GitHub Actions', 'GitLab CI'] },
  { name: 'Django', synonyms: [] },
  { name: 'Laravel', synonyms: [] },
  { name: 'C#', synonyms: ['CSharp', 'C Sharp'] },
  { name: 'Kotlin', synonyms: [] },
  { name: 'Android', synonyms: ['Android SDK', 'Android development'] },
  { name: 'iOS', synonyms: ['Swift', 'SwiftUI', 'Objective-C'] },
  { name: 'PostgreSQL', synonyms: ['Postgres', 'PSQL'] },
  { name: 'MySQL', synonyms: ['MariaDB'] },
  { name: 'MongoDB', synonyms: ['Mongo'] },
  { name: 'SQL Server', synonyms: ['MSSQL', 'MS SQL', 'T-SQL'] },
  { name: 'Redis', synonyms: [] },
  { name: 'GraphQL', synonyms: ['Apollo'] },
  { name: 'Firebase', synonyms: [] },
  { name: 'Linux', synonyms: ['Ubuntu', 'Shell scripting'] },
  { name: 'Selenium', synonyms: [] },
  { name: 'Playwright', synonyms: [] },
  { name: 'Git', synonyms: ['GitHub', 'GitLab'] },
  { name: 'Power BI', synonyms: ['PowerBI'] },
  { name: 'Ruby on Rails', synonyms: ['Rails', 'Ruby'] },
  { name: 'Shopify', synonyms: ['Liquid'] },
  { name: 'WordPress', synonyms: ['WP'] },
  { name: 'Magento', synonyms: ['Adobe Commerce'] },
  { name: 'UI/UX Design', synonyms: ['Figma', 'UI design', 'UX design', 'Product design'] },
  { name: 'Manual Testing', synonyms: ['Manual QA', 'Functional testing'] },
  { name: 'Business Analysis', synonyms: ['Business analyst', 'BA'] },
  { name: 'Project Management', synonyms: ['Scrum master', 'Project manager', 'Agile'] },
];


/** Short landing copy for the remaining technology pages; the shared sections come from buildLanding. */
function lite(name: string, synonyms: string[], role: string, what: string, uses: string[], look: string[], related: string[], popular = false): SkillSeed {
  return {
    name, synonyms, popular,
    landing: {
      tagline: `${role} who are available now from approved IT companies.`,
      intro: [
        `${what} Teams hire ${name} specialists when a project needs depth quickly, and the bench is where experienced people are free to join within days.`,
        `The developers below are employed by IT companies and are between projects. Each profile lists years of experience, other skills and past projects, so you can judge real work rather than a keyword list.`,
      ],
      useCases: uses, lookFor: look, related,
    },
  };
}

export const MORE_SKILLS: SkillSeed[] = [
  lite('Azure', ['Microsoft Azure', 'Azure DevOps'], 'Cloud engineers on Microsoft Azure', 'Azure is the cloud of choice for many enterprises that already run on Microsoft software, from App Service and Functions to AKS, Azure SQL and identity with Entra ID.', ['Moving on-premises .NET and SQL Server workloads to Azure', 'Building CI/CD pipelines with Azure DevOps or GitHub Actions', 'Running containers on AKS with monitoring and cost control', 'Setting up networking, identity and access for regulated environments'], ['Hands-on work with App Service, Functions, AKS or Azure SQL, not only certificates', 'Infrastructure as code with Bicep or Terraform', 'Understanding of identity, networking and cost management', 'Monitoring and incident habits with Azure Monitor'], ['AWS', 'Kubernetes', 'Terraform', '.NET'], true),
  lite('DevOps', ['DevOps engineer', 'SRE', 'Site reliability', 'Platform engineer'], 'DevOps and platform engineers', 'DevOps engineers connect development and operations: build pipelines, environments, releases, monitoring and the habits that keep a product running.', ['Setting up CI/CD pipelines and release automation', 'Containerising services and running them on Kubernetes', 'Infrastructure as code with Terraform and cloud-native tools', 'Monitoring, alerting and on-call practices for production systems'], ['Production experience with at least one major cloud', 'Pipelines written and maintained by them, not just used', 'Comfort with Linux, networking and scripting', 'Security basics: secrets, least privilege and patching'], ['AWS', 'Azure', 'Kubernetes', 'Docker'], true),
  lite('Docker', [], 'Engineers who containerise and ship applications with Docker', 'Docker packages an application with everything it needs, so it runs the same on a laptop, a test server and production.', ['Containerising existing applications and their dependencies', 'Local development environments with Docker Compose', 'Slimming and securing images for production', 'Preparing services to run on Kubernetes or managed container platforms'], ['Writing clean multi-stage Dockerfiles', 'Experience with Compose and registries', 'Understanding of networking, volumes and image security', 'Practice with CI builds and caching'], ['Kubernetes', 'DevOps', 'AWS', 'Linux']),
  lite('Kubernetes', ['K8s', 'AKS', 'EKS', 'GKE'], 'Kubernetes engineers', 'Kubernetes runs containers at scale, handling deployment, scaling and recovery across many machines. It also adds real operational complexity, so experience matters.', ['Running microservices on EKS, AKS, GKE or self-managed clusters', 'Helm charts, GitOps and progressive delivery', 'Cluster upgrades, autoscaling and cost tuning', 'Observability with Prometheus, Grafana and logging stacks'], ['Operated a cluster in production, including an upgrade and an incident', 'Helm or Kustomize with a GitOps tool', 'Networking, ingress and RBAC knowledge', 'Capacity and cost awareness'], ['Docker', 'DevOps', 'AWS', 'Terraform'], true),
  lite('Terraform', [], 'Infrastructure engineers who work with Terraform', 'Terraform describes cloud infrastructure as code, so environments can be built, reviewed and repeated like software.', ['Building cloud foundations: networks, accounts and permissions', 'Modules and pipelines for repeatable environments', 'Importing and tidying infrastructure created by hand', 'Multi-cloud setups across AWS, Azure and Google Cloud'], ['Reusable modules with sensible state management', 'Remote state, locking and review workflows', 'Knowledge of the underlying cloud services', 'Safe change habits: plans, reviews and drift checks'], ['AWS', 'Azure', 'DevOps', 'Kubernetes']),
  lite('Go', ['Golang'], 'Go developers', 'Go is a compiled language known for simple code, fast builds and good concurrency, popular for APIs, infrastructure tools and high-throughput services.', ['High-throughput APIs and microservices', 'Command-line tools and infrastructure software', 'Concurrent workers, queues and streaming pipelines', 'Rewriting slow services from scripting languages'], ['Idiomatic Go, interfaces and error handling', 'Goroutines and channels used correctly', 'Experience with gRPC or REST and PostgreSQL', 'Testing, profiling and benchmarking habits'], ['Docker', 'Kubernetes', 'PostgreSQL', 'AWS']),
  lite('Data Engineering', ['ETL', 'Airflow', 'Spark', 'PySpark', 'Data engineer', 'Databricks', 'Snowflake'], 'Data engineers', 'Data engineers build the pipelines and warehouses that turn raw data into something analysts and products can use.', ['ETL and ELT pipelines with Airflow, Spark or dbt', 'Warehouses on Snowflake, BigQuery, Redshift or Databricks', 'Streaming data with Kafka', 'Data quality checks and reporting layers'], ['Strong SQL plus Python or Scala', 'Orchestration experience with Airflow or similar', 'Data modelling and warehouse design', 'Testing and monitoring of pipelines'], ['Python', 'AWS', 'Azure', 'Power BI'], true),
  lite('Machine Learning', ['ML', 'Deep learning', 'TensorFlow', 'PyTorch', 'Data science', 'Data scientist'], 'Machine learning engineers and data scientists', 'Machine learning engineers train, evaluate and deploy models that predict, classify or recommend, and they work closely with data and product teams.', ['Prediction, scoring and recommendation features inside products', 'Forecasting and anomaly detection on business data', 'Model serving, monitoring and retraining pipelines', 'Computer vision and language tasks with PyTorch or TensorFlow'], ['Projects taken from data to a deployed model', 'Sound evaluation habits and awareness of data leaks', 'Python, pandas and one deep learning framework', 'Experience with model deployment and monitoring'], ['Python', 'Data Engineering', 'AWS', 'Azure']),
  lite('Salesforce', ['SFDC', 'Apex', 'LWC', 'Salesforce developer', 'Salesforce admin'], 'Salesforce developers and administrators', 'Salesforce developers customise the platform with Apex, Lightning Web Components, flows and integrations to match how a business really sells and serves.', ['Custom objects, flows and automation for sales and service teams', 'Lightning Web Components and Apex development', 'Integrations with ERPs, payment systems and websites', 'Data migrations and org clean-ups'], ['Apex and LWC projects, not only admin work', 'Experience with integrations and governor limits', 'Salesforce certifications that match the work', 'Testing and deployment with source control'], ['JavaScript', 'SAP', 'Business Analysis', 'Project Management']),
  lite('SAP', ['SAP ABAP', 'ABAP', 'SAP HANA', 'S/4HANA', 'SAP consultant'], 'SAP consultants and ABAP developers', 'SAP runs finance, supply chain and manufacturing for many large companies, and projects often need consultants for a defined phase.', ['S/4HANA migrations and rollouts', 'ABAP development, reports and enhancements', 'Module configuration for finance, materials or sales', 'Integration with third-party systems'], ['Full project cycles in the module they claim', 'ABAP depth or functional configuration depth', 'Experience with migration or support phases', 'Clear documentation habits'], ['Salesforce', 'Business Analysis', 'SQL Server', 'Project Management']),
  lite('TypeScript', ['TS'], 'TypeScript developers', 'TypeScript adds types to JavaScript, which catches mistakes early and makes large code bases easier to change. It now sits behind most serious React, Angular and Node.js projects.', ['Typed front ends in React, Angular and Vue', 'Node.js APIs with NestJS or Express', 'Shared types between front end and back end', 'Migrating JavaScript code bases to TypeScript'], ['Comfort with generics and utility types', 'Strict mode used in real projects', 'Good testing habits', 'Experience on one front-end and one back-end framework'], ['React', 'Angular', 'Node.js', 'Next.js'], true),
  lite('Next.js', ['NextJS', 'Next'], 'Next.js developers', 'Next.js builds on React with server rendering, routing and API routes, and is common for marketing sites, e-commerce and SaaS products where speed and search visibility matter.', ['Server-rendered sites with strong SEO and fast pages', 'E-commerce storefronts and content platforms', 'Dashboards with server components and API routes', 'Moving React single-page apps to Next.js'], ['Understanding of server and client rendering', 'Performance work: images, caching and Core Web Vitals', 'TypeScript in daily use', 'Deployment experience on Vercel or containers'], ['React', 'TypeScript', 'Node.js', 'JavaScript']),
  lite('Google Cloud', ['GCP', 'Google Cloud Platform', 'BigQuery', 'GKE'], 'Google Cloud engineers', 'Google Cloud is strong in data, analytics and Kubernetes, and many teams use it alongside or instead of AWS and Azure.', ['Data platforms on BigQuery and Dataflow', 'Running services on GKE and Cloud Run', 'Migrating workloads from on-premises or other clouds', 'Identity, networking and cost setup'], ['Hands-on with BigQuery, GKE or Cloud Run', 'Infrastructure as code with Terraform', 'Security and networking basics', 'Monitoring and cost habits'], ['AWS', 'Azure', 'Kubernetes', 'Data Engineering']),
];

/** Builds the landing page content (600+ words with the shared sections) for a skill. */
export function buildLanding(s: SkillSeed) {
  const L = s.landing!;
  const n = s.name;
  return {
    title: `Hire ${n} Developers`,
    metaDescription: `Hire ${n} developers from the bench of approved IT companies. See experience, skills and match score, chat with the company and interview within days.`,
    tagline: L.tagline,
    intro: L.intro,
    sections: [
      {
        heading: `What ${n} developers on the bench typically work on`,
        paragraphs: [`Bench developers are not freshers waiting for a first job. They are employees of an IT company who finished a project recently and are waiting for the next one. The ${n} developers listed here have usually worked on client projects such as:`],
        bullets: L.useCases,
      },
      {
        heading: `What to look for when hiring a ${n} developer`,
        paragraphs: [`Every profile on this page shows years of experience, skills with years per skill, education and project history. Beyond the basics, these are the things experienced teams check before they shortlist a ${n} developer:`],
        bullets: L.lookFor,
      },
      {
        heading: 'How hiring works here',
        paragraphs: [
          `Search is open to everyone. Type what you need or upload your job description, and every ${n} developer gets a match score based on the skills you asked for, the role and the years of experience. The two best fits appear first, then the next three, then the longer list.`,
          'Create a free client account to open full profiles. Shortlisting a developer sends a request to the employing company; when it approves, you see the company name and contact person. You can message the company, ask about availability and rates, and send an interview time with your meeting link. The whole conversation stays in one thread per developer.',
          'You agree commercial terms directly with the company. There is no charge for clients to search, shortlist, chat or interview.',
        ],
      },
      {
        heading: `Why companies list ${n} developers here`,
        paragraphs: [
          `IT companies list their bench with us and are approved by our team before their developers appear, and clients can review them after a real conversation. A stronger company profile, better reviews and complete developer profiles move a company's developers higher in the results, so companies have every reason to keep their ${n} developer profiles accurate and complete.`,
          'Developer phone numbers, emails and resumes are visible only to the employing company, and company contact details are never shown to clients. Conversations and interview scheduling happen on the platform, so nobody gets unsolicited calls.',
        ],
      },
    ],
    faq: [
      { q: `How quickly can a ${n} developer start?`, a: 'Most bench developers can join within a few days to two weeks, because they are already employed and not serving a notice period elsewhere. Confirm the exact date with the company in the chat.' },
      { q: `Can I interview the ${n} developer before deciding?`, a: 'Yes. Once you have an account, pick a date and time from the chat, add your meeting link, and the company will confirm. You can interview as many shortlisted developers as you like.' },
      { q: `Who do I pay for a ${n} developer?`, a: 'You agree rates and terms directly with the company that employs the developer. We do not take a fee from clients.' },
      { q: `What if the ${n} developer is not the right fit?`, a: 'Talk to the company. Most companies can offer another developer from their bench with similar skills.' },
      { q: `Do I see the company name before signing up?`, a: 'No. Profiles show the developer, experience, skills and match score. The company name and contact person appear after you shortlist and the company approves your request.' },
    ],
    related: L.related,
  };
}

export const SEO_PAGES = [
  { path: '/', title: null, description: null },
  { path: '/search', title: 'Find bench developers by skill or job description', description: 'Search developers on the bench of approved IT companies. See experience, skills and match score, then chat with the company.' },
  { path: '/companies', title: 'IT companies with developers on the bench', description: 'Browse approved IT companies, ranked by profile quality and client reviews, and see how many developers each has available.' },
  { path: '/pricing', title: 'Pricing for companies', description: 'One fixed price per developer per month. Free for clients.' },
  { path: '/for-companies', title: 'List your bench developers', description: 'Turn idle bench time into billable projects. List developers, get found by clients and answer chats.' },
  { path: '/how-it-works', title: 'How it works', description: 'How clients find and hire bench developers, and how IT companies list them.' },
  { path: '/about', title: 'About', description: null },
  { path: '/contact', title: 'Contact us: hiring, listing and account help', description: 'Questions about hiring a bench developer, listing your bench or your account? Email us or send a message. We reply within one working day.' },
];

/* The full dictionary the seed loads. */
export const ALL_SKILLS: SkillSeed[] = [...SKILLS, ...MORE_SKILLS];
