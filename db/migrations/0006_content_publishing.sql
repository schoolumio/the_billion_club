-- Let staff publish news and opportunities without a developer.
DO $$ BEGIN
  CREATE TYPE content_status AS ENUM ('draft', 'published', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE announcements
  ADD COLUMN IF NOT EXISTS status content_status NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS announcements_live_idx ON announcements(status, pinned DESC, published_at DESC);

ALTER TABLE opportunities
  ADD COLUMN IF NOT EXISTS status content_status NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS how_to_apply text,
  ADD COLUMN IF NOT EXISTS apply_url text CHECK (apply_url IS NULL OR apply_url ~ '^https://'),
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS opportunities_live_idx ON opportunities(status, kind, created_at DESC);
