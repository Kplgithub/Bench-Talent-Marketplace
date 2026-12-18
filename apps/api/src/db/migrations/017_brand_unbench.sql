-- The site is now called Unbench (was the placeholder name BenchHire).
-- Replace the old name in text that is already saved in the database, so
-- existing installs show the new name without a reseed.
UPDATE settings SET value = replace(value::text, 'BenchHire', 'Unbench')::jsonb, updated_at = now()
  WHERE value::text LIKE '%BenchHire%';
UPDATE site_content SET value = replace(value::text, 'BenchHire', 'Unbench')::jsonb, updated_at = now()
  WHERE value::text LIKE '%BenchHire%';
UPDATE seo_pages SET title = replace(title, 'BenchHire', 'Unbench'), description = replace(description, 'BenchHire', 'Unbench'), updated_at = now()
  WHERE title LIKE '%BenchHire%' OR description LIKE '%BenchHire%';
UPDATE email_templates SET subject = replace(subject, 'BenchHire', 'Unbench'), body = replace(body, 'BenchHire', 'Unbench'), updated_at = now()
  WHERE subject LIKE '%BenchHire%' OR body LIKE '%BenchHire%';
UPDATE blog_posts SET author_name = replace(author_name, 'BenchHire', 'Unbench')
  WHERE author_name LIKE '%BenchHire%';
