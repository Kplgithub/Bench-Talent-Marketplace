-- GST invoices: buyer GST details for companies and clients (optional; a GSTIN fills the state).
ALTER TABLE companies ADD COLUMN gstin text, ADD COLUMN billing_address text, ADD COLUMN billing_state text;
ALTER TABLE clients   ADD COLUMN gstin text, ADD COLUMN billing_address text, ADD COLUMN billing_state text;
-- Names of files attached to an email (invoice PDFs), for the admin email log and tests.
ALTER TABLE email_log ADD COLUMN attachments text[];

INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES (
  'invoice_issued', 'Invoice (PDF attached)', 'Your {{siteName}} invoice {{invoiceNumber}}',
  E'Hi {{name}},\n\nYour invoice {{invoiceNumber}} dated {{date}} for {{amount}} is attached as a PDF. It shows the GST breakup for your records.\n\nYou can also download it any time from your account.\n\nThe {{siteName}} team',
  ARRAY['name','invoiceNumber','amount','date']
) ON CONFLICT (key) DO NOTHING;
