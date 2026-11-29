-- Members' data rights (Nigeria Data Protection Act 2023): change email, close account.
ALTER TABLE verification_tokens DROP CONSTRAINT IF EXISTS verification_tokens_kind_check;
ALTER TABLE verification_tokens ADD CONSTRAINT verification_tokens_kind_check CHECK (kind IN ('email', 'phone', 'password_reset', 'invite', 'email_change'));
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS pending_email text,
  ADD COLUMN IF NOT EXISTS closed_at timestamptz;
