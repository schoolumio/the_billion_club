-- Staff invitations and two-step sign-in (authenticator app).
ALTER TABLE verification_tokens DROP CONSTRAINT IF EXISTS verification_tokens_kind_check;
ALTER TABLE verification_tokens ADD CONSTRAINT verification_tokens_kind_check CHECK (kind IN ('email', 'phone', 'password_reset', 'invite'));

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS totp_secret_enc text,          -- AES-256-GCM encrypted, never stored in plain text
  ADD COLUMN IF NOT EXISTS totp_pending_enc text,         -- secret being set up, not yet confirmed
  ADD COLUMN IF NOT EXISTS totp_enabled_at timestamptz,
  ADD COLUMN IF NOT EXISTS totp_last_step bigint,         -- blocks re-use of the same code
  ADD COLUMN IF NOT EXISTS invited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS invited_at timestamptz;

CREATE TABLE IF NOT EXISTS recovery_codes (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recovery_codes_user_idx ON recovery_codes(user_id) WHERE used_at IS NULL;
