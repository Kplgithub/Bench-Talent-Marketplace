-- Company team roles: owner, manager, hr (old 'member' becomes 'manager').
ALTER TABLE company_members DROP CONSTRAINT IF EXISTS company_members_member_role_check;
UPDATE company_members SET member_role='manager' WHERE member_role='member';
ALTER TABLE company_members ALTER COLUMN member_role SET DEFAULT 'manager';
ALTER TABLE company_members ADD CONSTRAINT company_members_member_role_check CHECK (member_role IN ('owner','manager','hr'));
-- Invite email names the role.
UPDATE email_templates SET body = replace(body, 'account on {{siteName}}. Set your password', 'account on {{siteName}} as {{roleName}}. Set your password') WHERE key='team_invite';
UPDATE email_templates SET placeholders='{name,inviterName,companyName,roleName,setPasswordUrl}' WHERE key='team_invite';
