-- Contact page v2: who is writing and about what.
ALTER TABLE contact_messages ADD COLUMN company text;
ALTER TABLE contact_messages ADD COLUMN role text;
ALTER TABLE contact_messages ADD COLUMN topic text;

-- Better search title and description, only where the admin has not changed them.
UPDATE seo_pages SET title = 'Contact us: hiring, listing and account help' WHERE path = '/contact' AND title = 'Contact';
UPDATE seo_pages SET description = 'Questions about hiring a bench developer, listing your bench or your account? Email us or send a message. We reply within one working day.' WHERE path = '/contact' AND description IS NULL;
