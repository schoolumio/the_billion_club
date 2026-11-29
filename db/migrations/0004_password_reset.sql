-- Password reset: a new single-use token kind, and a timestamp used to sign
-- out every existing session when a password changes.
ALTER TABLE verification_tokens DROP CONSTRAINT IF EXISTS verification_tokens_kind_check;
ALTER TABLE verification_tokens ADD CONSTRAINT verification_tokens_kind_check CHECK (kind IN ('email', 'phone', 'password_reset'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;
CREATE INDEX IF NOT EXISTS verification_tokens_user_kind_idx ON verification_tokens(user_id, kind) WHERE used_at IS NULL;
