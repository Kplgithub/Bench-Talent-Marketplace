-- Support chat: a visitor or a signed-in user talks to the site's support team (admins).
-- Separate from the client-company chat (threads/messages), so none of that chat's rules apply here.
CREATE TABLE support_conversations (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid REFERENCES users(id) ON DELETE CASCADE,
  visitor_token_hash text UNIQUE,
  name               text NOT NULL,
  email              text NOT NULL,
  page_url           text,
  status             text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  last_message_at    timestamptz NOT NULL DEFAULT now(),
  user_last_read_at  timestamptz,
  admin_last_read_at timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR visitor_token_hash IS NOT NULL)
);
CREATE INDEX support_conversations_user_idx ON support_conversations(user_id);
CREATE INDEX support_conversations_last_idx ON support_conversations(last_message_at DESC);

CREATE TABLE support_messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES support_conversations(id) ON DELETE CASCADE,
  sender          text NOT NULL CHECK (sender IN ('user','admin')),
  admin_user_id   uuid REFERENCES users(id) ON DELETE SET NULL,
  body            text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_messages_conv_idx ON support_messages(conversation_id, created_at);

INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES
  ('support_reply', 'Support chat: reply to the user', 'Reply from the {{siteName}} support team',
   E'Hi {{name}},\n\nOur support team replied to your message:\n\n"{{preview}}"\n\nOpen the chat to reply: {{chatUrl}}\n\nThe {{siteName}} team', '{name,preview,chatUrl}'),
  ('support_new_chat', 'Support chat: new chat (admin)', 'New support chat from {{userName}}',
   E'Hi,\n\n{{userName}} ({{userEmail}}) started a support chat:\n\n"{{preview}}"\n\nReply here: {{inboxUrl}}\n\nThe {{siteName}} system', '{userName,userEmail,preview,inboxUrl}')
ON CONFLICT (key) DO NOTHING;
