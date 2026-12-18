-- The pricing page is shown again (with the hiring cost calculator). It was hidden in 012.
UPDATE seo_pages SET noindex = false, in_sitemap = true WHERE path = '/pricing';
-- Old seeded copy described monthly slots; let the page's own title and description show.
UPDATE seo_pages SET title = NULL WHERE path = '/pricing' AND title = 'Pricing for companies';
UPDATE seo_pages SET description = NULL WHERE path = '/pricing' AND description = 'One fixed price per developer per month. Free for clients.';
