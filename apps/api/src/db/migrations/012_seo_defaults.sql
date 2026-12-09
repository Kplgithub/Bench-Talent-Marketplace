-- SEO: page titles and descriptions now live in the website code (one helper per page).
-- Clear the old seeded values so the new copy shows, but keep anything an admin typed.
UPDATE seo_pages SET title = NULL WHERE (path, title) IN (
  ('/search', 'Find bench developers by skill or job description'),
  ('/companies', 'IT companies with developers on the bench'),
  ('/for-companies', 'List your bench developers'),
  ('/how-it-works', 'How it works'),
  ('/about', 'About'),
  ('/contact', 'Contact us: hiring, listing and account help'),
  ('/pricing', 'Pricing for companies')
);
UPDATE seo_pages SET description = NULL WHERE (path, description) IN (
  ('/search', 'Search developers on the bench of approved IT companies. See experience, skills and match score, then chat with the company.'),
  ('/companies', 'Browse approved IT companies, ranked by profile quality and client reviews, and see how many developers each has available.'),
  ('/for-companies', 'Turn idle bench time into billable projects. List developers, get found by clients and answer chats.'),
  ('/how-it-works', 'How clients find and hire bench developers, and how IT companies list them.'),
  ('/contact', 'Questions about hiring a bench developer, listing your bench or your account? Email us or send a message. We reply within one working day.'),
  ('/pricing', 'One fixed price per developer per month. Free for clients.')
);
-- The pricing page is hidden.
UPDATE seo_pages SET noindex = true, in_sitemap = false WHERE path = '/pricing';
