-- Email log improvements: which template was sent, the provider's message id,
-- and removal of one-time links that were previously stored in full.
ALTER TABLE email_outbox ADD COLUMN IF NOT EXISTS template text;
ALTER TABLE email_outbox ADD COLUMN IF NOT EXISTS provider_id text;
UPDATE email_outbox SET body = regexp_replace(body, '([?&]token=)[A-Za-z0-9_.~%-]+', '\1[removed]', 'g') WHERE body ~ 'token=';
CREATE INDEX IF NOT EXISTS email_outbox_created_idx ON email_outbox(created_at DESC);
